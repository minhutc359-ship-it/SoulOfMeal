import {isCount,isRecord} from '../core/contracts.ts';
import type {Save} from '../core/save.ts';
import type {Roads} from './roads.ts';
import type {Archetype} from './world.ts';

export const quarry={grunt:'Sóc Hạt Dẻ',ranger:'Linh trà',mage:'Pháp sư trà',healer:'Tinh linh gạo',assassin:'Ớt săn đêm',tank:'Hộ vệ nồi',boss:'Thủ lĩnh'} satisfies Record<Archetype,string>;
export const camps={grove:{name:'Rừng Hạt Dẻ',size:5},tea:{name:'Trà Viện',size:3},port:{name:'Bến Đom Đóm',size:4},forge:{name:'Lò Than Đỏ',size:3}};
export type Camp=keyof typeof camps;
export type Patrol={camp:Camp;round:number;kills:string[]};
export function validPatrol(v:unknown){
  if(!isRecord(v)||typeof v.camp!=='string'||!Object.hasOwn(camps,v.camp)||!isCount(v.round))return false;
  const size=camps[v.camp as Camp].size;
  return Array.isArray(v.kills)&&v.kills.length<=size&&new Set(v.kills).size===v.kills.length&&
    v.kills.every(k=>typeof k==='string'&&/^hunt-[0-4]$/.test(k)&&Number(k.slice(-1))<size);
}
export function canHunt(r:Roads,key:string):key is Camp{
  if(!Object.hasOwn(camps,key)||r.here!=='town')return false;
  if(r.patrol&&r.patrol.kills.length<camps[r.patrol.camp].size)return false;
  return Array.from({length:camps[key as Camp].size},(_,i)=>key+'-'+i).every(id=>r.dead.includes(id));
}

export const counts=()=>({kill:0,elite:0,boss:0,flower:0,herb:0,satchel:0});
type Totals=ReturnType<typeof counts>;
const keys=Object.keys(counts()) as (keyof Totals)[];
export function validCounts(v:unknown):v is Totals{
  return isRecord(v)&&keys.every(k=>isCount(v[k]));
}
export type Contract={id:string;key:keyof Totals;goal:number;title:string;line:string;gold:number;essence:number};
export const story:Contract[]=[
  {id:'smoke',key:'kill',goal:6,title:'Vết muội dưới đáy bát',line:'Lilia lau chiếc bát của bà bán trà. Sáu dấu chân hiện trên lớp muội. Đẩy lùi bầy quái để tìm người đem bát đến.',gold:28,essence:1},
  {id:'ink',key:'flower',goal:2,title:'Nét chữ trong cánh sen',line:'Dạ Vũ nhận ra mực tàng hình. Nghiền hai bông Sen Huyết hái trên gác Tháp để đọc tên người gửi.',gold:48,essence:2},
  {id:'watch',key:'elite',goal:2,title:'Người giữ cổng cuối cùng',line:'Lời nhắn bảo tìm một người gác bếp đã bỏ phiên trực. Hạ hai tinh anh đang giữ chuông gọi ca. Mỗi đợt săn lại ở rừng có một tinh anh.',gold:65,essence:2},
  {id:'suppertime',key:'boss',goal:1,title:'Bát cơm người đi muộn',line:'Bên trong chuông khắc tên Nanh Lửa. Hắn giữ bếp sáng để người gác cuối cùng còn cơm khi trở về. Hạ một thủ lĩnh ở Lò Than hoặc Tháp để lấy lại dùi chuông.',gold:100,essence:4},
];
export const ending='Tiếng chuông ngân. Người gác cuối cùng bước qua cửa, vai phủ tro trắng. Bà bán trà đẩy chiếc bát tới trước anh. “Mẹ vẫn để riêng phần con.” Từ ấy, quán luôn chừa một chỗ bên bếp cho người đi muộn.';
export function daily(day:number):Contract[]{
  return [
    {id:'hunt',key:'kill',goal:6+2*(day%3),title:'Dọn lối xe hàng',line:'Hạ quái ở Tháp hoặc các vùng gần làng.',gold:30,essence:1},
    day%2?{id:'gather',key:'herb',goal:3,title:'Bếp đỏ lửa',line:'Nhặt nguyên liệu từ quái hoặc hái thảo mộc ở Tháp.',gold:24,essence:1}:
      {id:'gather',key:'flower',goal:2,title:'Sen trên mây',line:'Hái Sen Huyết trên gác Tháp.',gold:32,essence:1},
    {id:'elite',key:'elite',goal:1,title:'Chặn đầu đàn',line:'Hạ một tinh anh có thuộc tính. Có thể mở đợt săn lại.',gold:36,essence:1},
    {id:'boss',key:'boss',goal:1,title:'Tiếng gầm từ Tháp',line:'Hạ một thủ lĩnh trong Hành trình. Luyện tập không tính.',gold:65,essence:2},
    {id:'goods',key:'satchel',goal:2,title:'Vật cũ còn dùng',line:'Nhận hai trang bị mới từ quái, rương hoặc ghép mảnh ký ức.',gold:35,essence:1},
  ];
}
export function book(save:Save,day:number){
  const raw=save.quest.huntBoard;
  const old=isRecord(raw)?raw:{};
  const stamp=isCount(old.day)?Math.max(day,old.day):day;
  const total=validCounts(old.total)?{...old.total}:counts();
  const today=stamp===old.day&&validCounts(old.today)?{...old.today}:counts();
  const paid=stamp===old.day&&Array.isArray(old.paid)?old.paid.filter((v):v is string=>typeof v==='string'&&daily(stamp).some(d=>d.id===v)):[];
  const scene=isCount(old.scene)?Math.min(old.scene,story.length):0;
  return {day:stamp,total,today,paid,scene};
}
// Only persist changes between consecutive snapshots of the same climb.
export function recordWork(save:Save,day:number,prior?:Totals,after?:Totals){
  if(!after)return;
  const state=book(save,day);
  for(const key of keys){
    const delta=after[key]-(prior?.[key]??0);
    if(delta<0)throw Error('Quest counter moved backwards');
    state.today[key]+=delta;
    state.total[key]+=delta;
  }
  save.quest.huntBoard=state;
}
export function complete(save:Save,day:number,id:string){
  const state=book(save,day);
  if(day!==state.day)return;
  const chapter=story[state.scene],isStory=chapter?.id===id;
  const task=isStory?chapter:daily(day).find(t=>t.id===id&&!state.paid.includes(id));
  if(!task||(isStory?state.total:state.today)[task.key]<task.goal)return;
  if(isStory)state.scene++;else state.paid.push(id);
  save.quest.huntBoard=state;
  save.profile.essence+=task.essence;
  return task;
}
