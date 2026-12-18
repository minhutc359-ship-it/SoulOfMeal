import './tavern.css';
import { drawSprite,loadSprite,portraits } from '../adventure/art.ts';
import { waitingForSupper } from './invitations.ts';
import lilia from './art/lilia.webp';
import { stamp } from './art.ts';
import { SPIRITS, isSpirit } from '../adventure/content.ts';
import { GUESTS, RECIPES } from './content.ts';
import type { Guest, RecipeId } from './content.ts';
import { busyWorkers } from './state.ts';
import { canCook, canHost, portions } from './service.ts';
import { button, checkbox, newid, node, seconds, seed, selector } from './dom.ts';
import type { Panel } from './dom.ts';

const guests:Guest[]=['trader','traveler','farmer'];
const lines={
  trader:['Đi đường xa, ta thèm một bữa nóng.','Đúng vị quê nhà!'],
  traveler:['Nghe nói Lilia đã tìm lại chiếc bát?','Mình sẽ kể cho cả bến sông!'],
  farmer:['Gừng hôm nay mới nhổ đấy.','Mai tôi đem thêm rau đến!'],
};

type Waiter={table:number;from:number;orders:string};
function showServer(parent:HTMLElement,id:string,route:Waiter,signal:AbortSignal,paused:boolean){
  const canvas=node(parent,'canvas','','inn-server');
  canvas.width=canvas.height=172;
  canvas.setAttribute('aria-hidden','true');
  const still=paused || !!parent.closest('[data-still=true]') || matchMedia('(prefers-reduced-motion:reduce)').matches;
  const x=(index:number)=>index<0?4:12+index*34;
  const to=x(route.table), from=x(route.from);
  canvas.style.left=to+'%';
  const ctx=canvas.getContext('2d')!;
  void loadSprite(id).then(sprite=>{
    if(signal.aborted)return;
    const duration=still?0:Math.max(270,Math.abs(to-from)*11);
    const start=performance.now();
    let frame=0,prev=-60;
    function animate(time:number){
      if(signal.aborted)return;
      const elapsed=Math.max(0,time-start);
      if(elapsed-prev>=33){
        prev=elapsed;
        const moving=elapsed<duration;
        const pos=moving?from+(to-from)*elapsed/duration:to;
        canvas.style.left=pos+'%';
        ctx.clearRect(0,0,172,172);
        drawSprite(ctx,sprite,moving?'run':'idle',Math.floor(elapsed*.03),86,168,moving && to<from?-1:1,165);
      }
      if(!still)frame=requestAnimationFrame(animate);
    }
    animate(start);
    signal.addEventListener('abort',()=>cancelAnimationFrame(frame),{once:true});
  }).catch(()=>canvas.remove());
}

export function restaurantView(panel:Panel,route:Waiter) {
  const {host, service, snapshot, run, go, chime}=panel;
  const {save,village,time}=snapshot;
  const inn=node(host,'section','','inn');
  if(!canHost(save)){
    inn.classList.add('inn-locked');
    const clerk=node(inn,'img');clerk.src=lilia;clerk.alt='Lilia';
    const welcome=node(inn,'div','','inn-bar');
    node(welcome,'h3','Lilia · Quán Vạn Vị');
    node(welcome,'p','Ta muốn mời ba vị khách cũ về ăn. Giúp ta tìm lại tên trên chiếc bát nhé!');
    node(welcome,'p','Gói món trong Túi đồ, vượt một tầng Hành trình cùng hộp cơm hoặc hoàn thành Chương I để mở quán.');
    button(welcome,'Đến bếp',()=>go('kitchen'));
    button(welcome,'Mở túi đồ',()=>go('bag'),false,true);
    return;
  }

  const current=village.restaurant;
  const manual=current?.manual && current.open;
  const tables=node(inn,'div','','inn-tables');
  const bar=node(inn,'div','','inn-bar');
  const instruction=node(bar,'p','','inn-intro');
  instruction.setAttribute('aria-live','polite');
  const paused=current?.pausedAt!==undefined;
  const seats:HTMLButtonElement[]=[];
  const visitors=current?.open ? [] : waitingForSupper(save);
  if(current){
    const key=current.id+'|'+current.orders.map(o=>o.status==='served'?'1':'0').join('');
    const old=route.orders.split('|');
    route.from=old[0]===current.id?route.table:-1;
    route.table=old[0]===current.id?route.table:-1;
    current.orders.forEach((order,i)=>{
      if(order.status==='served' && (old[0]!==current.id || old[1]?.[i]!=='1'))route.table=i;
    });
    route.orders=key;
    if(current.open || route.table>=0)showServer(tables,current.staff.server??'chr_bunbo_holinh',route,panel.signal,paused);
  }
  let holding:RecipeId|undefined;
  function serve(index:number) {
    if(!manual || !current || !holding){
      instruction.textContent='Chọn món trên khay rồi chạm vào khách đang chờ món đó.';
      return;
    }
    const recipe=holding;
    void run(()=>service.serveTable(current.id,index,recipe),'harvest');
  }
  guests.forEach((initial,index)=>{
    const visitor=visitors[index];
    if(visitor){
      const ready=portions(save,visitor.recipe)>0;
      const seat=button(tables,'',()=>{
        if(ready)void run(()=>service.shareSupper(visitor.recipe),'harvest');
        else go('kitchen',visitor.recipe);
      });
      seat.className='inn-seat inn-visitor';
      const bubble=node(seat,'span','','inn-speech');
      node(bubble,'small',visitor.person+' · Tầng '+visitor.floor);
      stamp(node(bubble,'b',(ready?'Mời ăn · ':'Nấu · ')+RECIPES[visitor.recipe].name),visitor.recipe);
      const portrait=node(seat,'img','','inn-guest');
      portrait.src=portraits[visitor.actor];portrait.alt=visitor.person;
      seat.title=visitor.line+' '+visitor.benefit;
      return;
    }
    const order=current?.orders[index];
    const guest=order?.guest??initial;
    const served=order?.status==='served';
    const waiting=order?.status==='waiting'||order?.status==='blocked';
    const seat=button(tables,'',()=>serve(index),!manual||paused||!waiting);
    seats.push(seat);
    seat.className='inn-seat';
    seat.dataset.seat=String(index);
    seat.dataset.state=order?.status??'welcome';
    const bubble=node(seat,'span','','inn-speech');
    node(bubble,'small',order?`Bàn ${index+1} · ${GUESTS[guest].name}`:GUESTS[guest].name);
    if(order){
      const meal=node(bubble,'b',RECIPES[order.recipe].name);
      stamp(meal,order.recipe);
      const status=node(bubble,'strong');
      if(served) {
        status.textContent='Đã phục vụ';
        node(bubble,'em',`+${order.payout} vàng`);
      } else if(waiting && current?.manual) {
        status.textContent=seconds(order.deadline-(current.pausedAt??time));
        if(!paused)status.dataset.deadline=String(order.deadline);
      } else if(order.status==='waiting'){
        status.textContent='Gọi món sau '+seconds(order.readyAt-time);
        status.dataset.orderAt=String(order.readyAt);
      } else status.textContent=order.status==='blocked'?'Thiếu món':order.status==='cancelled'?'Đã hủy':'Khách đã về';
    }else node(bubble,'span',lines[guest][0]!);
    const actor=node(seat,'span','','inn-guest');
    actor.style.backgroundPosition=`${guests.indexOf(guest)*50}% ${served?100:0}%`;
    actor.style.animationDelay=`${index*-.73}s`;
    if(served) node(seat,'span',lines[guest][1]!,'inn-thanks');
  });

  if(current?.open) {
    if(paused){
      instruction.textContent='Đã giữ món và thời gian cho các bàn. Tiếp tục khi sẵn sàng.';
      const actions=node(bar,'div','','inn-actions');
      button(actions,'Tiếp tục dọn',()=>void run(()=>service.pauseShift(current.id,false)));
      button(actions,'Đóng ca đang mở',()=>void run(()=>service.closeRestaurant(current.id)),false,true);
      return;
    }
    instruction.textContent=manual?'Kéo món hoặc chạm món rồi chọn bàn. Rời quán bằng menu để giữ bàn.':
      'Ca tự động · Quán lấy món ngon nhất từ túi khi khách gọi.';
    const row=node(bar,'div','','inn-actions');
    const tray=node(row,'div','','inn-tray');
    const dishes=new Map<RecipeId,HTMLButtonElement>();
    function select(recipe:RecipeId){
      holding=recipe;
      for(const [id,el] of dishes) el.setAttribute('aria-pressed',String(id===recipe));
      seats.forEach((seat,i)=>seat.dataset.correct=String(!seat.disabled && current?.orders[i]?.recipe===recipe));
      instruction.textContent=RECIPES[recipe].name+' · Chọn bàn đang chờ món này.';
      chime('tap');
    }
    for(const recipe of current.menu){
      const count=portions(save,recipe);
      if(!manual || !count) {
        const ready=button(tray,'Nấu '+RECIPES[recipe].name+' · '+count,()=>go('kitchen',recipe),false,true);
        stamp(ready,recipe);
        continue;
      }
      const dish=button(tray,RECIPES[recipe].name+' ×'+count,()=>select(recipe));
      dish.dataset.dish=recipe;dish.setAttribute('aria-pressed','false');
      stamp(dish,recipe);dishes.set(recipe,dish);
      let pointer:number|undefined;
      let ghost:HTMLElement|undefined;
      const clear=()=>{ghost?.remove();ghost=undefined;pointer=undefined;};
      dish.onpointerdown=e=>{
        if(e.button!==0 || !e.isPrimary)return;
        pointer=e.pointerId;dish.setPointerCapture(pointer);
      };
      dish.onpointermove=e=>{
        if(e.pointerId!==pointer)return;
        if(!ghost){
          select(recipe);
          ghost=node(inn,'div','','inn-ghost');stamp(ghost,recipe);
        }
        ghost.style.left=e.clientX+'px';ghost.style.top=e.clientY+'px';
      };
      dish.onpointerup=e=>{
        if(e.pointerId!==pointer)return;
        const target=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLButtonElement>('[data-seat]');
        clear();
        if(target && !target.disabled){
          holding=recipe;
          target.focus({preventScroll:true});
          serve(Number(target.dataset.seat));
        }
      };
      dish.onpointercancel=clear;dish.onlostpointercapture=clear;
    }
    button(row,'Đóng ca đang mở',()=>void run(()=>service.closeRestaurant(current.id)),false,true);
    return;
  }

  const earned=current?.orders.reduce((sum,o)=>sum+o.payout,0)??0;
  if(save.quest.supperGuest && !save.quest.guestFed){
    const canServe=portions(save,'mushroom_soup')>0;
    const guest=button(bar,canServe?'Mời Nấm Vương ăn canh':'Nấu canh cho Nấm Vương',()=>{
      if(canServe)void run(()=>service.serveGuest(),'harvest');
      else go('kitchen','mushroom_soup');
    });
    stamp(guest,'mushroom_soup');
  }
  const choices=node(bar,'div','','inn-menu');
  const chosen=new Map<RecipeId,HTMLInputElement>();
  const catalog=(Object.keys(RECIPES) as RecipeId[]).filter(id=>canCook(save,id));
  const stock=(id:RecipeId)=>portions(save,id);
  const menu=()=>[...chosen].filter(([,box])=>box.checked).map(([id])=>id);
  function update(){
    const selected=menu();
    const count=selected.reduce((n,id)=>n+stock(id),0);
    instruction.textContent=(current?'Ca trước · '+earned+' vàng. ':'')+(selected.length?
      `Đã chọn ${selected.length}/3 món · ${count} phần. Tự dọn cần 3 phần, thưởng 3 vàng mỗi bàn.`:
      'Chọn 1–3 món trong túi. Tự tay dọn để nhận thêm 3 vàng mỗi bàn.');
    manualStart.disabled=count<3 || selected.some(id=>!stock(id));
    autoStart.disabled=!selected.length;
    for(const input of chosen.values()) input.disabled=selected.length>=3&&!input.checked;
  }
  for(const id of catalog.sort((a,b)=>stock(b)-stock(a))){
    const check=checkbox(choices,`${RECIPES[id].name} · ${stock(id)} phần`);
    stamp(check.parentElement!,id);
    check.checked=panel.focus?panel.focus===id:!!current?.menu.includes(id);
    check.onchange=update;
    chosen.set(id,check);
  }
  const working=busyWorkers(village);
  const available=save.collection.filter(isSpirit).filter(id=>!working.has(id));
  const options:[string,string][]=[['','Không giao việc'],...available.map<[string,string]>(id=>[id,SPIRITS[id].name])];
  const row=node(bar,'div','','inn-actions');
  const staffing=node(row,'details');
  node(staffing,'summary','Phân công');
  const staff=node(staffing,'div','','inn-staff');
  const cook=selector(staff,'Phụ bếp · gọi sớm hoặc chờ thêm 12 giây khi tự dọn',options);
  const waiter=selector(staff,'Phục vụ · thêm 12 giây nhận tiền boa',options);
  button(staff,'Xong',()=>staffing.open=false);
  const start=(byHand:boolean)=>void run(()=>service.openRestaurant(menu(),{cook:cook.value||null,server:waiter.value||null},newid(),seed(),byHand));
  button(row,'Đến bếp',()=>go('kitchen',menu()[0]),false,true);
  const autoStart=button(row,'Mở ca ba bàn',()=>start(false),false,true);
  autoStart.title='Phục vụ tự động';
  const manualStart=button(row,'Tự tay dọn',()=>start(true));
  update();
}
