import type {TowerBattle} from './combat.ts';
import type {Token} from './roads.ts';
import {nearest,signs} from './roads.ts';
import type {Save} from '../core/save.ts';
import {guidance} from '../village/supper.ts';

export const houses={
  kitchen:'Bếp làng',garden:'Vườn làng',bag:'Túi đồ',restaurant:'Quán Vạn Vị',fishing:'Bến cá',spirits:'Vị Linh'
} as const;
export type House=keyof typeof houses;
export const house=(k:string):k is House=>Object.hasOwn(houses,k);

// Walk on the actual platforms. The caller still has to satisfy proximity at arrival.
export function villageStep(b:TowerBattle,goal:Token){
  const h=b.hero,road=b.map.route,idx=road.findIndex(p=>p.id===h.grounded);
  const dx=goal.x-h.x,dir=dx>0?1:-1;
  const p=road[idx];
  if(p&&nearest(b)?.key===goal.key&&Math.abs(dx)<24)return {motion:0,jump:false,arrived:true} as const;
  const next=road[idx+dir];
  const ahead=p?(dir>0?p.x+p.width-h.x:h.x-p.x):Infinity;
  const jump=!!p&&!!next&&ahead<30&&Math.abs(dx)>ahead&&next.y<p.y;
  const motion=Math.abs(dx)<4?0:dir;
  return {motion,jump,arrived:false} as const;
}
export function townGuide(b:TowerBattle, save:Save){
  const r=b.roads!;
  const [title,line,where]=guidance(save);
  const next=r.step===9&&!r.hearth;
  const hasBowl=['lotus_porridge','lotus_porridge_q1','lotus_porridge_q2'].some(k=>save.inventory.stacks[k]);
  const target=next&&!r.archive?r.pages.length===3?'scribe':'road':
    next?hasBowl?'lilia':'kitchen':where==='tower'?'road':where;
  const order=next&&!r.archive?'Sổ đường núi':next?'Bữa cháo đoàn viên':title;
  const text=next&&!r.archive?'Tìm trang sổ ở tầng 2, 4 và 7. Gặp Dạ Vũ để ghép lại.':next&&hasBowl?'Mang cháo đến Lilia để thắp lại lửa làng.':next?'Nấu Cháo hạt sen rồi đem về cho Lilia. Giữ món trong túi.':line;
  return `<div class="town-guide"><b>${order}</b><p>${text}</p>
    <div class="road-floors">
      ${signs(b).filter(t=>house(t.key)||['road','board','scribe','cook','bed','lilia'].includes(t.key)).map(t=>
        `<button data-walk="${t.key}">${t.key===target?'★ ':''}${t.title}</button>`).join('')}
    </div></div>`;
}
