import {book,camps,canHunt,daily,ending,story} from './orders.ts';
import type {Camp,Contract} from './orders.ts';
import type {Save} from '../core/save.ts';
import type {TowerBattle} from './combat.ts';
import {icon} from '../village/art.ts';
import board from './art/pass/board.webp';
import bloom from './art/pass/bloom.webp';
import {dailyKey} from './save.ts';

export function orderBoard(save:Save,b:TowerBattle,notice:string){
  const state=book(save,dailyKey()),r=b.roads!,quest=story[state.scene];
  const row=(t:Contract,storyline=false)=>{
    const progress=(storyline?state.total:state.today)[t.key],paid=state.paid.includes(t.id);
    const ready=progress>=t.goal&&!paid;
    const reward=t.gold+' vàng Tháp · '+t.essence+' tinh hoa';
    return `<article class="job-row" data-claimable="${ready}">
      <div><b>${t.title}</b><p>${t.line}</p>
      <small>${reward}</small>
      <progress max="${t.goal}" value="${Math.min(progress,t.goal)}" aria-label="${t.title}"></progress></div>
      <button data-order="${t.id}" data-day="${state.day}" ${ready?'':'disabled'}>${paid?'Đã nhận':ready?'Nhận thưởng':Math.min(progress,t.goal)+' / '+t.goal}</button>
    </article>`;
  };
  const p=r.patrol;
  const active=p&&p.kills.length<camps[p.camp].size?p:null;
  return `<section class="job-board">
    <div class="job-column"><h3><img src="${board}" alt="">Chuông cuối phiên · ${Math.min(4,state.scene+1)}/4</h3>
      <p role="status">${notice||'Việc tự ghi nhận khi chơi Hành trình. Nhận thưởng trực tiếp tại đây.'}</p>
      ${quest?row(quest,true):'<p>'+ending+'</p>'}
      <h3>Đợt săn lại</h3>
      ${active?`<p>${camps[active.camp].name} · Đợt ${active.round} · ${active.kills.length}/${camps[active.camp].size} đã hạ</p>
        ${r.here!==active.camp?'<button data-camp="'+active.camp+'">Tới điểm săn</button>':''}`:
        `<p>Dọn hết quái một vùng, về làng để mở đợt mới. Mỗi đợt có tinh anh mang khiên. Lò Than có cả Nanh Lửa.</p>
        <div class="hunt-lanes">${(Object.keys(camps) as Camp[]).map(key=>{
          const down=r.dead.filter(id=>id.startsWith(key+'-')).length;
          return `<button data-hunt="${key}" ${canHunt(r,key)?'':'disabled'}>${camps[key].name} · ${down}/${camps[key].size}</button>`;
        }).join('')}</div>`}
      ${r.here!=='town'?'<button class="secondary" data-tower="roads">Địa đồ · Về làng</button>':''}
    </div>
    <div class="job-column"><h3>${icon('gold')}Việc hôm nay · ${state.paid.length}/5</h3><small>Đổi lúc 0 giờ Việt Nam. Nhớ nhận thưởng trong ngày.</small>
      ${daily(state.day).map(t=>row(t)).join('')}
    </div>
    <div class="job-column spoil-log"><h3><img src="${bloom}" alt="">Chiến lợi phẩm gần đây</h3>
    <p>Quái thường cho vàng và 18% cơ hội rơi nguyên liệu. Tinh anh có 25% cơ hội rơi trang bị, thủ lĩnh có 65% cơ hội rơi linh vật. Đồ trùng hoặc đầy kho tự đổi thành vàng.</p>
    ${(b.build.history??[]).map(line=>'<p>'+line.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</p>').join('')}
    </div></section>`;
}
