import type { Roads, Token } from './roads.ts';
import type { TowerBattle } from './combat.ts';

export type Mail={sent:number;floor:number;carrying:boolean;favor:number};
const notes=[
  {key:'leaf',place:'grove',name:'Diệp Nhi',where:'Rừng Hạt Dẻ',item:'Gói hạt',line:'Hạt dẻ khâu trong áo mưa… Mẹ từng gói thế này cho những người chèo đò. Cậu tìm giúp mình chiếc mái chèo có khắc tên bà nhé.'},
  {key:'boat',place:'port',name:'Lam Vũ',where:'Bến Đom Đóm',item:'Mái chèo',line:'Đây là nét khắc của người đã đưa cả làng qua trận lũ. Bà gửi danh sách khách đi đò lên chuyến gió cuối. Đưa nó về cho người ghi sổ nhé.'},
  {key:'scribe',place:'town',name:'Dạ Vũ',where:'Làng Ẩm Thực',item:'Sổ đò',line:'Trang cuối chỉ có tên người lái. Bà đã quay lại đón chuyến sau cùng, dù biết nước sắp ngập cả bếp. Từ nay ta sẽ thắp đèn bên bến mỗi tối.'}
] as const;
export const letter=(r:Roads)=>notes[r.mail?.sent??0];
export function postSigns(b:TowerBattle,nodes:Token[]){
  const sky=b.map.gallery?.sky,r=b.roads!;
  if(!sky || r.here!==null)return;
  const at=(id:string,key:string,title:string,art:string)=>{
    const s=b.map.surfaces.find(q=>q.id===id)!;
    nodes.push({key,title,art,x:s.x+s.width/2,y:s.y});
  };
  const n=letter(r);
  const available=n&&!r.mail?.carrying&&(r.mail?.floor??0)<b.map.floor;
  if(available || b.hero.y<b.map.portal.y-200){
    at(sky.lift,'upwind',sky.title,'wind');
    at(sky.path[0]!,'downwind','Về gác','portal');
    if(available)at(sky.path.at(-1)!,'parcel',n.item,'memory');
    else at(sky.path.at(-1)!,'returnPost','Về gác','portal');
  }
}
export function postAction(b:TowerBattle,k:string,action:string){
  const r=b.roads!,sky=b.map.gallery?.sky,n=letter(r);
  if(sky && (k==='upwind'||k==='downwind'||k==='returnPost')){
    const up=k==='upwind',s=b.map.surfaces.find(q=>q.id===(up?sky.path[0]:sky.lift))!;
    if(up && b.map.seed%3===0 && b.state.gustUntil===undefined)b.state.gustUntil=b.tick+540;
    if(up)b.hero.facing=s.x>b.map.width/2?-1:1;
    Object.assign(b.hero,{x:s.x+s.width/2,y:s.y,vx:0,vy:0,grounded:s.id,jumps:0,dashEnd:0});
    return up?sky.title+' · '+(s.x>b.map.width/2?'←':'→')+' Nhảy qua bốn nhịp cầu. Rơi xuống có thể lên lại.':'Đã về gác. Cổng tầng ở bậc bên cạnh.';
  }
  if(!n)return '';
  if(k==='parcel'&&sky&&!r.mail?.carrying&&(r.mail?.floor??0)<b.map.floor){
    r.mail={sent:r.mail?.sent??0,favor:r.mail?.favor??0,floor:b.map.floor,carrying:true};
    const fast=b.tick<(b.state.gustUntil??0);
    if(fast)b.build.gold+=12;
    delete b.state.gustUntil;
    return (fast?'Kịp gió · +12 vàng. ':'')+n.item+' · Giao cho '+n.name+' tại '+n.where+'. Chạm trụ lần nữa để về gác.';
  }
  if(r.mail?.carrying && k===n.key && r.here===n.place && (action==='send-guard'||action==='send-focus')){
    r.mail.sent++;
    r.mail.carrying=false;
    if(action==='send-guard')r.mail.favor++;
    return 'Đã giao '+r.mail.sent+'/3 · '+(action==='send-guard'?'Né sóng chuông nhận thêm khiên.':'Né sóng chuông hồi thêm Mana.')+
      (r.mail.sent<3?' Tìm chuyến tiếp theo ở gác tầng cao hơn.':' Đèn bến đã sáng.');
  }
  return '';
}
export function journal(r:Roads){
  const n=letter(r),m=r.mail;
  const progress=n?m?.carrying?n.item+' · Giao cho '+n.name+' tại '+n.where+'.':'Tìm trụ gió cạnh cổng tầng có gác'+(m?' sau tầng '+m.floor:'')+'.':'Đã thắp đèn ở bến đò.';
  return 'Thư trên mây · '+(m?.sent??0)+'/3 · '+progress+
    (m?.sent?' Né sóng chuông · +'+(m.favor*5)+' khiên, +'+((m.sent-m.favor)*4)+' Mana.':'');
}
