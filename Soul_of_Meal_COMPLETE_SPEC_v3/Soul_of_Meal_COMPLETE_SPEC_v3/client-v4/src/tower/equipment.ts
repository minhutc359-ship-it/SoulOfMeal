import {jewels} from './vault.ts';

function sockets(b:TowerBattle){
  const v=b.roads?.vault;
  if(!v?.seals.length)return '';
  return `<div class="gem-kit"><b>Ngọc Bếp Ngầm · ${v.inlaid.length}/2</b>${v.seals.map(id=>{
    const gem=jewels[id],on=v.inlaid.includes(id),worn=!!b.build.gear[gem.slot];
    const block=!b.safeArea()||b.hero.cast||b.hero.hp<=0?'Rời giao tranh':on?'':!worn?'Cần mặc '+gem.label:v.inlaid.length===2?'Tháo một ngọc':'';
    return `<button data-inlay="${id}" aria-pressed="${on}" ${block?'disabled':''}>${icon(gem.slot)} ${gem.name} · ${block||(on?'Tháo':'Khảm')}<small>${gem.label} · ${on&&!worn?'Tạm ngưng · ':''}${gem.effect}</small></button>`;
  }).join('')}</div>`;
}

import {proposal,sale} from './forge.ts';
import { seals } from './first-feast.ts';
import { storyActors } from '../adventure/art.ts';
import { icon } from '../village/art.ts';
import { provisionsText } from '../village/supper.ts';
import { HEROES } from './heroes.ts';
import { ATTRIBUTES,ITEMS,SLOTS,RARITIES,RELIC_TEXT,powerOf } from './progression.ts';
import type { Build,Gear,Slot } from './progression.ts';
import type { TowerBattle } from './combat.ts';
import './equipment.css';

const slots=Object.keys(SLOTS) as Slot[];
const names={hp:'HP tối đa',mana:'Mana',attack:'Công',defense:'Thủ',move:'Di chuyển',crit:'Chí mạng',haste:'Giảm hồi chiêu'};
type Stat=keyof typeof names;
const format=(value:number,id:Stat)=>
  ['move','crit','haste'].includes(id)?(Math.round(value*1000)/10)+'%':String(Math.round(value*10)/10);

// Re-evaluate the whole loadout, including caps and relic trade-offs.
import {school} from './weapon.ts';
export function compare(build:Build,item:Gear){
  const gear={...build.gear};
  const removing=gear[item.slot]===item.id;
  if(removing)delete gear[item.slot];else gear[item.slot]=item.id;
  const old=powerOf(build),next=powerOf({...build,gear});
  return (Object.keys(names) as Stat[]).filter(id=>Math.abs(next[id]-old[id])>.00001)
    .map(id=>`<div class="compare-stat"><span>${names[id]}</span>${format(old[id],id)} → <b data-up="${next[id]>old[id]}">${format(next[id],id)}</b></div>`).join('');
}

function workbench(build:Build,pick:Gear){
  const plan=proposal(build,pick.id);
  const parts=plan?.candidates.map(id=>{
    const item=ITEMS[id]!;
    return `<label><input type="checkbox" value="${id}">${icon(item.slot)}<span>${item.name}<br>+${item.value} ${ATTRIBUTES[item.stat]}</span></label>`;
  }).join('');
  return `<details class="forge-panel"><summary>Hợp thành</summary>
    ${plan?`<p>Dùng <b>${pick.name}</b> và hai món ${RARITIES[pick.tier]} chưa mặc. Cả ba sẽ mất.</p>
    <p>Nhận <b>${plan.result.name}</b> · ${RARITIES[plan.result.tier]} · +${plan.result.value} ${ATTRIBUTES[plan.result.stat]}</p>
    <div class="forge-parts">${parts}</div>
    <small class="forge-note" role="status">${plan.candidates.length<2?'Cần thêm đồ cùng bậc.':plan.cost>build.gold?'Chưa đủ vàng Tháp.':'Chọn hai món trong danh sách.'}</small>
    <button type="button" data-forge="${pick.id}" ${plan.cost>build.gold||plan.candidates.length<2?'disabled':''}>Xác nhận · ${plan.cost} vàng</button>`:
    '<p>Món này đã đạt bậc tối đa hoặc bạn đã có đủ các món bậc kế tiếp cùng loại.</p>'}
    </details>
    <details class="forge-panel"><summary>Bán · ${sale(pick)} vàng</summary>
    <button type="button" data-sell="${pick.id}">Xác nhận bán ${pick.name}</button></details>`;
}

export function paperDoll(b:TowerBattle, heroId:string, chosen:string, selectedSlot:Slot|undefined, receipt:string){
  const {build,stats}=b;
  const actor=HEROES.find(h=>h.id===heroId)??HEROES[0]!;
  const safe=b.safeArea();
  const all=build.inventory.map(id=>ITEMS[id]!).filter(Boolean);
  const visible=all.filter(item=>!selectedSlot||item.slot===selectedSlot).sort((a,b)=>b.tier-a.tier||b.value-a.value);
  const pick=visible.find(item=>item.id===chosen)??visible.find(i=>i.id===build.lastFind?.item)??visible[0];
  const current=pick?build.gear[pick.slot]:undefined;
  const equipped=pick && current===pick.id;
  const slot=(id:Slot)=>{
    const item=ITEMS[build.gear[id]??''];
    return `<button type="button" data-wear-slot="${id}" data-owned="${!!item}" data-tier="${item?.tier??-1}"
       aria-pressed="${id===selectedSlot}" aria-label="${SLOTS[id]} · ${item?.name??'Trống'}">
       ${icon(id)}<small>${SLOTS[id]}</small>${item?'<b>+'+item.value+'</b>':''}</button>`;
  };
  const goods=visible.map(item=>`<button type="button" class="rack-goods" data-inspect-item="${item.id}" aria-label="${item.name} · ${RARITIES[item.tier]}"
      data-tier="${item.tier}" aria-pressed="${item===pick}">
    ${icon(item.slot)}<small>+${item.value}</small>${build.gear[item.slot]===item.id?'<b>Đang mặc</b>':''}
    </button>`).join('');
  const details=pick?`<div class="tower-comp" aria-live="polite">
    <strong>${pick.name}</strong>
    ${school(pick.id)?`<p><b>${school(pick.id)!.title}</b> · ${school(pick.id)!.detail}</p>`:''}
    <p>${RARITIES[pick.tier]} · +${pick.value} ${ATTRIBUTES[pick.stat]}</p>
    ${pick.relic!==undefined?'<p>'+RELIC_TEXT[pick.relic]+'</p>':''}
    ${current&&!equipped?'<small>Thay '+ITEMS[current]!.name+'</small>':''}
    ${compare(build,pick)||'<small>Chỉ số đã chạm giới hạn.</small>'}
    ${current&&!equipped&&ITEMS[current]?.relic!==undefined?'<small>Mất hiệu ứng · '+RELIC_TEXT[ITEMS[current]!.relic!]+'</small>':''}
    <button type="button" ${equipped?'data-gear-remove="'+pick.slot+'"':'data-item="'+pick.id+'"'} ${safe?'':'disabled'}>
      ${safe?equipped?'Tháo':'Trang bị':'Cần ra khỏi tầm quái'}</button>
    ${safe?equipped?'<small>Tháo món này để hợp thành hoặc bán.</small>':workbench(build,pick):''}
    </div>`:`<div class="tower-comp"><strong>${selectedSlot?SLOTS[selectedSlot]:'Rương đầu tiên'}</strong>
      <p>${selectedSlot?'Chưa có đồ cho ô này. Chạm lại ô để xem cả túi.':'Mở rương, hạ tinh anh hoặc gom hai mảnh ký ức trên cao để nhận đồ.'}</p>
      <button type="button" data-tower="trail">Xem đường đi</button></div>`;
  const support=provisionsText(build.supplies);
  return `<div class="armory">
    <div class="paper-doll">
      <div>${slots.slice(0,4).map(slot).join('')}</div>
      <section><h3>${actor.name}</h3><small>Cấp ${build.level} · ${Object.keys(build.gear).length}/8 ô</small>
        <img src="${storyActors[actor.id]}" alt="${actor.name}" draggable="false">
        <b>${stats.hp} HP · ${stats.mana} MP</b>
        <b>Công ${format(stats.attack,'attack')} · Thủ ${stats.defense}</b></section>
      <div>${slots.slice(4).map(slot).join('')}</div>
    </div>
    <div class="rack">
      <div class="rack-top"><button type="button" class="secondary" data-wear-slot="">${selectedSlot?SLOTS[selectedSlot]+' · Xem hết':'Kho '+all.length+'/48'}</button>
      <span>${icon('gold')}${build.gold}</span><span>${icon('forest_herb')}${build.ingredients}</span></div>
      <div class="rack-items" tabindex="0" aria-label="Trang bị trong kho" role="region">${goods}${Array.from({length:Math.max(0,10-visible.length)},()=>'<span></span>').join('')}</div>
      <small>${safe?'Cuộn kho, chạm một món để so chỉ số, bán hoặc hợp thành.':'Lùi xa quái để đổi đồ.'}</small>
      ${receipt}
    </div>
    <section class="rack-inspect">${details}${sockets(b)}
      ${build.seal?`<button class="secondary" data-tower="seals">${icon(seals[build.seal].icon)} Dấu bếp · ${seals[build.seal].name}</button>`:''}
      <div class="rack-supplies">${icon('bag')}<b>Hành trang làng</b>
      <p>${support|| (build.supplies?'Gói món trong Túi đồ làng rồi tiếp tục Hành trình để nhận một lần.':'Chỉ Hành trình nhận đồ từ Làng.')}</p></div>
    </section></div>`;
}

export function enableDrop(dialog:HTMLDialogElement,signal:AbortSignal){
  dialog.addEventListener('pointerdown',e=>{
    const button=(e.target as Element).closest<HTMLButtonElement>('[data-inspect-item]');
    if(!button||e.button!==0||!e.isPrimary)return;
    const id=button.dataset.inspectItem!;
    const item=ITEMS[id];
    if(!item)return;
    const rack=button.parentElement!;
    if(e.pointerType==='touch'&&rack.scrollHeight>rack.clientHeight)return;
    const target=dialog.querySelector<HTMLButtonElement>('[data-wear-slot="'+item.slot+'"]')!;
    const finish=()=>{ghost?.remove();delete target.dataset.drop;button.onpointermove=button.onpointerup=button.onpointercancel=button.onlostpointercapture=null;};
    let ghost:HTMLElement|undefined;
    button.setPointerCapture(e.pointerId);
    button.onpointermove=move=>{
      if(!ghost && Math.hypot(move.clientX-e.clientX,move.clientY-e.clientY)<8)return;
      if(!ghost){
        ghost=document.createElement('div');ghost.className='rack-ghost';ghost.innerHTML=icon(item.slot);dialog.append(ghost);
      }
      target.dataset.drop='true';ghost.style.left=move.clientX+'px';ghost.style.top=move.clientY+'px';
    };
    button.onlostpointercapture=button.onpointercancel=finish;
    button.onpointerup=up=>{
      const hit=!!ghost&&target.contains(document.elementFromPoint(up.clientX,up.clientY));
      finish();
      if(hit){
        button.click();
        dialog.querySelector<HTMLButtonElement>('[data-item="'+id+'"]:enabled')?.click();
      }
    };
  },{signal});
}
