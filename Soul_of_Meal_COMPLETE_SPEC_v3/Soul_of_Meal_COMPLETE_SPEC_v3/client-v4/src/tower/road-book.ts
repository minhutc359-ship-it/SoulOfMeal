import {townGuide} from './hometown.ts';
import type {Save} from '../core/save.ts';
import {places,districts,region,place,lockReason,nearest,travelIssue,count,signs} from './roads.ts';
import type {Stop,Place} from './roads.ts';
import {speak,tracker} from './errands.ts';
import type {TowerBattle} from './combat.ts';
import type {Run} from './save.ts';
import chart from './art/roads/chart.webp';
import lilia from '../village/art/lilia.webp';
import {portraits} from '../adventure/art.ts';
import type {SpiritId} from '../adventure/content.ts';
import {icon} from '../village/art.ts';
import {chapter} from './first-feast.ts';
import {river} from './river.ts';
import './roads.css';

const points={town:[18,73],grove:[19,30],tea:[50,28],port:[48,78],forge:[81,76],snow:[83,34]};
const chapters=[...chapter,...river];
import vaultArt from './art/signature/vault.webp';
export const hereName=(stop:Stop|null,run:Run)=>stop==='vault'?'Bếp Ngầm':place(stop)?districts[stop].name:'Tầng '+(stop??run.floor)+' · '+(chapters[(stop??run.floor)-1]?.name??'Vô tận');
import {journal,letter} from './post.ts';
export function roadBook(b:TowerBattle,run:Run,save?:Save){
  const r=b.roads!,task=tracker(b),busy=travelIssue(b);
  const zoneButton=(id:Place)=>{
    const locked=lockReason(run,id);
    return `<button data-zone="${id}" aria-pressed="${r.here===id}" data-target="${id===task.goal&&r.step<9}" data-lock="${!!locked}" style="left:${points[id][0]}%;top:${points[id][1]}%">${id===r.here?'◆ ':locked?'• ':id===task.goal&&r.step<9?'! ':''}${districts[id].name}</button>`;
  };
  const limit=Math.min(30,run.floor-1);
  const list=Array.from({length:limit},(_,i)=>i+1);
  for(let i=Math.max(31,run.floor-10);i<run.floor;i++)list.push(i);
  const goal=task.goal;
  const district=region(r);
  const open=lockReason(run,goal);
  const next=r.here===null?'':`<button data-trip="up">Về lượt leo · Tầng ${run.floor}</button>`;
  const missing=[2,4,7].find(f=>!r.pages.includes(f));
  const row=r.step===9&&!r.archive&&missing
    ? missing<run.floor&&r.here!==missing?`<button data-zone="${missing}">Tìm trang sổ · Tầng ${missing}</button>`:
      missing>run.floor?`<p>Tiếp tục leo đến tầng ${missing}.</p>`:''
    :task.local||r.hearth?'':`<button data-zone="${open?'town':goal}">Tới ${districts[open?'town':goal].name}</button>`;
  return `<div class="roads-atlas">
    <div class="roads-left">
      <div class="roads-chart" style="background-image:url('${chart}')">${places.map(zoneButton).join('')}</div>
      <div class="roads-location"><b>${hereName(r.here,run)}</b> ${next}</div>
      ${district==='town'&&save?townGuide(b,save):''}
      <div class="road-floors"><b>Lối Tháp</b>${list.map(n=>`<button data-zone="${n}" aria-pressed="${r.here===n}" title="${hereName(n,run)}">${n}</button>`).join('')}${!limit?'<small>Qua cổng để mở đường về tầng trước.</small>':''}</div>
    </div>
    <section class="roads-log">
      <small>${r.step===9?'SAU CHUYẾN ĐÒ':'CHUYẾN ĐÒ MẤT BÓNG · '+(r.step+1)+'/9'}</small>
      <h3>${task.title}</h3>
      <p>${task.line} <b>${task.subtitle}</b></p>
      ${busy?'<p role="status">'+busy+'</p>':row}
      <p>${journal(r)}</p>
      ${r.mail?.carrying&&letter(r)?.place!==r.here?`<button data-zone="${letter(r)!.place}">Gặp ${letter(r)!.name}</button>`:''}
      ${r.here==='town'? `<button data-vault-enter class="vault-entry" style="background-image:linear-gradient(90deg,#280e09ee,#280e0966),url(${vaultArt})">Bếp Ngầm · ${r.vault?.seals.length??0}/3 ngọc<br><small>Lấy hai ấn, mở Đỉnh Vạn Vị</small></button>`:r.here==='vault'?'<p>Nhảy qua các bậc đá. Đến sát cửa và dùng Tương tác. Khảm ngọc ở mục Trang bị.</p>':''}
      <div id="roads-detail" aria-live="polite">Chọn tên vùng trên địa đồ để xem đường đi.</div>
      ${r.step===9?'<p>Quà lần đầu về làng · 3 tinh hoa, 2 gạo đỏ, 2 gừng và 2 hạt sen.</p>':''}
      ${b.roadSkill?'<small>Q · Chiêu riêng khi còn ô trống</small>':''}
      ${r.step>=3?'<small>Khinh công · Nhảy hai lần, né trên không</small>':''}
      <details><summary>Việc của dân làng</summary>
      <p>Dạ Vũ · Sổ đường núi ${r.archive?'đã trả':r.pages.length+'/3'}<br>Gác cao tầng 2, 4, 7 · +2 Linh Ấn.</p>
      <p>Bạch Ngọc · Dọn đường đồi trà ${r.jobs.includes('tea')?'đã trả':count(r,'tea')+'/3'} và bến đò ${r.jobs.includes('port')?'đã trả':count(r,'port')+'/4'}. Về làng nhận vàng và Linh Ấn.</p>
      <p>Ngọc sương ${r.pearls.length}/3 · ${(['grove','tea','port'] as const).map(id=>(r.pearls.includes(id)?'✓ ':'')+districts[id].name).join(' · ')}.</p></details>
      ${district?'<small>Đường nối · '+districts[district].links.map(id=>'<button data-zone="'+id+'">'+districts[id].name+'</button>').join(' ')+'</small>':''}
      <button data-tower="orders">Bảng việc · Săn quái</button> <button class="secondary" data-tower="trail">Xem địa hình</button>
    </section></div>`;
}
export function destination(b:TowerBattle,run:Run,id:Stop){
  const info=place(id)?districts[id]:null;
  const block=lockReason(run,id)||travelIssue(b);
  return `<b>${hereName(id,run)}</b><p>${info?info.hint:'Đường đã mở. Có thể tìm trang sổ còn thiếu. Không nhận lại thưởng đã lĩnh.'}</p>`+
   (b.roads?.here===id?'Bạn đang ở đây.':block?block:`<button data-trip="${id}">Đến ${hereName(id,run)}</button>`);
}
export function conversation(b:TowerBattle){
  const t=nearest(b);
  if(!t)return '';
  const speech=speak(b,t.key);
  const r=b.roads!;
  const hearth=t.key==='lilia'&&r.here==='town'&&r.step===9&&r.archive&&!r.hearth;
  const portrait=t.actor==='npc_lilia'?lilia:t.actor?portraits[t.actor as SpiritId]:null;
  return `<article class="road-talk">${portrait?`<img src="${portrait}" alt="">`:icon('lotus_charm')}
   <div><small>${b.map.name}</small><h3>${t.title}</h3><p>${speech.line}</p>
   <div class="tower-dialog-actions">${speech.choices.map(([id,text])=>`<button data-say="${id}">${text}</button>`).join('')}
   ${r.here==='town'&&t.key==='scribe'?'<button data-tower="memories">Đọc Hồi ức Vị Linh</button>':''}
   ${r.here==='town'&&t.key==='lilia'&&r.step===1?'<button data-walk="grove">Đi tới Rừng Hạt Dẻ</button>':''}
   ${hearth?'<button data-tower="serve">Mời một bát cháo · Thắp lửa</button>':''}
   ${r.here==='town'&&t.key==='lilia'?'<button data-walk="kitchen">Đến bếp</button><button data-walk="road">Lên Tháp</button>':''}
   <button data-tower="roads" class="secondary">Địa đồ</button></div></div></article>`;
}
export function indicator(b:TowerBattle){
  const r=b.roads!,task=tracker(b);
  const next=signs(b).find(t=>t.key===task.key);
  return r.step===9?task.title:next||r.here!==null?task.label:task.title;
}
