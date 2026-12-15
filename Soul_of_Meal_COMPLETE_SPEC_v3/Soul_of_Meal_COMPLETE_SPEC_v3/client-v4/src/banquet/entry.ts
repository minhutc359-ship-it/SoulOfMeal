import type { SaveStore } from '../core/save.ts';
import { localDay } from '../core/clock.ts';
import { normalize } from '../core/mix.ts';
import { menuTone } from '../core/handheld.ts';
import { getSave } from '../adventure/progress.ts';
import { finished, GOAL, hint, legal, kitchenTurn, MOVES, readKitchen, TYPES } from './rules.ts';
import './kitchen.css';

const names = ['Cà chua','Bắp','Cải thìa','Cà tím','Tôm','Bánh bao'];
const bonuses = ['', 'quét hàng', 'quét cột', 'quét cùng loại'];
export function mountKitchen(host: HTMLElement, saves: SaveStore, exit: () => void) {
  const profile=getSave(saves);
  const {sfx,reducedMotion}=normalize(profile.settings);
  const motion=!reducedMotion && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const controller=new AbortController();
  const {signal}=controller;
  host.innerHTML=`
    <section class="match-kitchen" aria-labelledby="kitchen-title">
      <div class="pantry"><h2 id="kitchen-title" tabindex="-1">Tiệc sắc màu</h2>
        <div class="dish-stats"><b id="dish-score"></b><b id="dish-left"></b></div>
        <progress id="dish-progress" aria-label="Điểm" max="${GOAL}"></progress>
        <p id="dish-reward"></p>
        <p id="dish-message" role="status"></p>
        <div class="dish-actions"><button id="dish-back" class="secondary">Quay lại</button>
          <button id="dish-help">Luật</button><button id="dish-hint">Gợi ý</button></div>
      </div>
      <div id="dish-board" role="group" aria-label="Bàn nguyên liệu"></div>
      <dialog class="home-modal" aria-label="Luật ghép nguyên liệu"><header><h2>Bí quyết của Lilia</h2>
        <form method="dialog"><button aria-label="Đóng">×</button></form></header>
        <p>Đổi hai ô cạnh nhau để xếp ít nhất ba món giống nhau theo hàng hoặc cột. Dùng ngón tay kéo, chạm từng ô hoặc dùng phím mũi tên và Enter.</p>
        <p>Ghép 4 tạo ô quét hàng hoặc cột. Ghép từ 5 tạo ô quét cả loại. Ghép lại ô đặc biệt để kích hoạt nó.</p>
        <p>Mỗi món được 10 điểm. Chuỗi tự ghép nhân điểm từng đợt đến ×4. Đạt ${GOAL} điểm trong ${MOVES} lượt để thắng. Đổi sai hay hết nước đi đều không trừ lượt.</p>
        <p>Ván được lưu sau mỗi nước đi. Thắng lần đầu trong ngày nhận đủ nguyên liệu nấu Canh nấm hành ở Bếp làng.</p></dialog>
    </section>`;
  const el=(id:string)=>host.querySelector<HTMLElement>('#'+id)!;
  const grid=el('dish-board');
  const message=el('dish-message');
  const action=el('dish-hint') as HTMLButtonElement;
  const help=host.querySelector('dialog')!;
  const tiles=Array.from({length:64},(_,i)=>{
    const button=document.createElement('button');
    button.type='button';
    button.dataset.tile=String(i);
    button.innerHTML='<i></i><span></span>';
    grid.append(button);
    return button;
  });
  let state=readKitchen(profile);
  let busy=false, selected=-1;
  const delay=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
  function paint(cells:number[], hints:number[]=[]) {
    tiles.forEach((button,i)=>{
      const tile=cells[i]!, kind=tile%TYPES, effect=Math.floor(tile/TYPES);
      button.setAttribute('aria-label',[names[kind],bonuses[effect],'hàng '+(1+Math.floor(i/8)),'cột '+(i%8+1)].filter(Boolean).join(' '));
      button.setAttribute('aria-pressed',String(selected===i));
      button.classList.toggle('suggest',hints.includes(i));
      button.classList.toggle('special',!!effect);
      button.firstElementChild!.setAttribute('style','background-position:'+(kind%3*50)+'% '+(kind>=3?100:0)+'%');
      button.lastElementChild!.textContent=['','↔','↕','Màu'][effect]!;
    });
  }
  function draw(text='') {
    const b=state.board;
    const end=b && finished(b);
    if (b) paint(b.cells);
    grid.inert=!b || !!end;
    el('dish-score').textContent=(b?.score??0)+' / '+GOAL;
    el('dish-left').textContent=(b?.moves??MOVES)+' lượt';
    (el('dish-progress') as HTMLProgressElement).value=b?.score??0;
    el('dish-reward').textContent='Kỷ lục '+state.best+'  ·  '+(state.paid>=localDay()?'Đã nhận quà hôm nay':'Quà ngày · Nấm hương và hành lá');
    action.textContent=end?'Chơi lại':!b?'Thử lại':'Gợi ý';
    message.textContent=text || (end ? (b.score>=GOAL?'Đã dọn tiệc!':'Hết lượt. Thử ghép 4 để tạo chuỗi dài hơn.') : 'Đổi hai ô cạnh nhau để ghép từ 3 món.');
  }
  async function commit(command:number|[number,number]) {
    if (busy) return;
    busy=action.disabled=true;
    grid.setAttribute('aria-busy','true');
    selected=-1;
    try {
      const next=await kitchenTurn(saves,state.revision,command);
      if (signal.aborted) return;
      const points=next.board.score-(state.board?.score??0);
      state=next;
      if (next.waves.length) menuTone('confirm',sfx);
      if (motion) for (const [k,wave] of next.waves.entries()) {
        paint(wave.cells);
        message.textContent='Chuỗi '+(k+1)+'  ·  +'+wave.points+' điểm';
        for (const i of wave.hits) tiles[i]!.firstElementChild!.animate(
          [{transform:'scale(1)'},{transform:'scale(1.18)',filter:'brightness(1.8)'},{transform:'scale(.15)',opacity:0}],{duration:155});
        await delay(150);
        if (signal.aborted) return;
        paint(next.waves[k+1]?.cells??next.board.cells);
        wave.drop.forEach((d,i)=>{ if(d) tiles[i]!.firstElementChild!.animate(
          [{transform:'translateY(-'+d*100+'%)'},{transform:'none'}],{duration:160,easing:'ease-out'}); });
        await delay(165);
        if (signal.aborted) return;
      }
      if (next.board.score>=GOAL) menuTone('reward',sfx);
      draw(next.reward?'Thắng! Đã nhận 1 nấm hương và 1 hành lá.'
        : !finished(next.board) && points>0 ? '+'+points+' điểm  ·  '+(next.refreshed?'Đổi bàn miễn phí':'Chuỗi '+next.waves.length) : '');
      if (finished(next.board)) {action.disabled=false; action.focus({preventScroll:true});}
    } catch {
      if (signal.aborted) return;
      try {state=readKitchen(getSave(saves));} catch { /* Keep the last committed board. */ }
      draw('Chưa ghi được nước đi. Đã nạp lại ván gần nhất.');
    } finally {
      busy=action.disabled=false;
      grid.removeAttribute('aria-busy');
    }
  }
  const fresh=()=>void commit(crypto.getRandomValues(new Uint32Array(1))[0]!);
  function choose(i:number) {
    const b=state.board;
    if (busy || !b || finished(b) || i<0) return;
    if (selected>=0 && Math.abs(selected%8-i%8)+Math.abs((selected>>3)-(i>>3))===1) {
      const a=selected;
      selected=-1;
      if (!legal(b.cells,a,i)) {draw('Chưa có bộ ba. Bạn vẫn còn nguyên lượt.');return;}
      void commit([a,i]);
    } else {
      selected=selected===i?-1:i;
      paint(b.cells);
    }
  }
  let pointer:{x:number;y:number;id:number;from:number}|undefined;
  const index=(target:EventTarget|null)=>tiles.indexOf((target as Element)?.closest('button')!);
  grid.addEventListener('pointerdown',e=>{
    if (!e.isPrimary || busy || e.button!==0) return;
    const from=index(e.target);
    if (from<0) return;
    pointer={x:e.clientX,y:e.clientY,id:e.pointerId,from};
    grid.setPointerCapture(e.pointerId);
  },{signal});
  grid.addEventListener('pointercancel',()=>{pointer=undefined;},{signal});
  grid.addEventListener('pointerup',e=>{
    if (pointer?.id!==e.pointerId) return;
    const {x,y,from}=pointer;
    pointer=undefined;
    const dx=e.clientX-x,dy=e.clientY-y;
    if (Math.max(Math.abs(dx),Math.abs(dy))<tiles[0]!.offsetWidth*.32) {choose(from);return;}
    const horizontal=Math.abs(dx)>Math.abs(dy);
    const dest=from+(horizontal?Math.sign(dx):8*Math.sign(dy));
    if (!tiles[dest] || horizontal && (dest>>3)!==(from>>3)) return;
    selected=from;
    choose(dest);
  },{signal});
  grid.addEventListener('click',e=>{if(e.detail===0) choose(index(e.target));},{signal});
  grid.addEventListener('keydown',e=>{
    const delta=({ArrowLeft:-1,ArrowRight:1,ArrowUp:-8,ArrowDown:8} as Record<string,number>)[e.key];
    if (!delta) return;
    e.preventDefault();
    const i=index(e.target);
    if (Math.abs(delta)===8 || (i>>3)===((i+delta)>>3)) tiles[i+delta]?.focus({preventScroll:true});
  },{signal});
  action.addEventListener('click',()=>{
    if (!state.board || finished(state.board)) return fresh();
    selected=-1;
    const pair=hint(state.board.cells);
    paint(state.board.cells,pair);
    message.textContent='Đổi hai ô sáng cạnh nhau.';
    tiles[pair[0]!]!.focus({preventScroll:true});
  },{signal});
  el('dish-back').addEventListener('click',exit,{signal});
  el('dish-help').addEventListener('click',()=>help.showModal(),{signal});
  el('kitchen-title').focus();
  if (!state.board) fresh(); else draw();
  return ()=>{controller.abort();help.close();host.replaceChildren();};
}
